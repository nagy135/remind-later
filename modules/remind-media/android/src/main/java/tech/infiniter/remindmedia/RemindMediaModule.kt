package tech.infiniter.remindmedia

import android.app.AlarmManager
import android.content.ClipData
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.ImageDecoder
import android.graphics.Matrix
import android.graphics.pdf.PdfRenderer
import android.media.ThumbnailUtils
import android.net.Uri
import android.os.Build
import android.os.ParcelFileDescriptor
import android.provider.OpenableColumns
import android.provider.Settings
import android.util.Size
import android.webkit.MimeTypeMap
import androidx.core.content.FileProvider
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.functions.Queues
import java.io.File
import java.util.Locale
import java.util.UUID
import kotlin.math.roundToInt

class AttachmentProvider : FileProvider()

class RemindMediaModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()
  private val root: File
    get() = File(context.filesDir, "attachments")
  private val notification: () -> Unit = { sendEvent("onShare") }

  override fun definition() = ModuleDefinition {
    Name("RemindMedia")
    Events("onShare")
    OnStartObserving { ShareInbox.onShare = notification }
    OnStopObserving {
      if (ShareInbox.onShare === notification) ShareInbox.onShare = null
    }

    AsyncFunction("takeShare") {
      val share = ShareInbox.take()
      if (share == null) null else {
        val attachments = share.files.mapNotNull { uri ->
          runCatching { importAttachment(uri, null, share.mimeType) }.getOrNull()
        }
        mapOf("text" to share.text, "attachments" to attachments, "failed" to share.files.size - attachments.size)
      }
    }

    AsyncFunction("importFile") { uri: String, name: String, mimeType: String? ->
      importAttachment(Uri.parse(uri), name, mimeType)
    }

    AsyncFunction("deleteAttachment") { id: String ->
      attachmentDirectory(id).deleteRecursively()
    }

    AsyncFunction("openAttachment") { id: String, name: String, mimeType: String, share: Boolean ->
      val file = File(attachmentDirectory(id), safeName(name))
      check(file.isFile) { "This attachment is missing." }
      val uri = FileProvider.getUriForFile(context, "${context.packageName}.attachments", file)
      val intent = if (share) {
        Intent(Intent.ACTION_SEND).setType(mimeType).putExtra(Intent.EXTRA_STREAM, uri)
      } else {
        Intent(Intent.ACTION_VIEW).setDataAndType(uri, mimeType)
      }
      intent.clipData = ClipData.newRawUri(file.name, uri)
      intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      val activity = appContext.throwingActivity
      activity.startActivity(if (share) Intent.createChooser(intent, "Share attachment") else intent)
    }.runOnQueue(Queues.MAIN)

    Function("canScheduleExactly") {
      Build.VERSION.SDK_INT < Build.VERSION_CODES.S ||
        context.getSystemService(AlarmManager::class.java).canScheduleExactAlarms()
    }

    AsyncFunction("openAlarmSettings") {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        appContext.throwingActivity.startActivity(
          Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:${context.packageName}"))
        )
      }
    }.runOnQueue(Queues.MAIN)
  }

  private fun importAttachment(uri: Uri, suppliedName: String?, declaredType: String?): Map<String, Any?> {
    val resolver = context.contentResolver
    val pickerFile = uri.scheme == "file" && suppliedName != null &&
      File(requireNotNull(uri.path)).canonicalFile.toPath().startsWith(context.cacheDir.canonicalFile.toPath())
    require(uri.scheme == "content" || pickerFile)
    require(uri.authority != "${context.packageName}.attachments")
    val displayName = suppliedName ?: runCatching {
      resolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)
        ?.use { if (it.moveToFirst()) it.getString(0) else null }
    }.getOrNull() ?: uri.lastPathSegment
    val providerType = runCatching { resolver.getType(uri) }.getOrNull()
    val extension = displayName?.substringAfterLast('.', "")?.lowercase(Locale.ROOT)
    val guessedType = extension?.let { MimeTypeMap.getSingleton().getMimeTypeFromExtension(it) }
    val mimeType = sequenceOf(providerType, guessedType, declaredType)
      .filterNotNull()
      .firstOrNull { it != "application/octet-stream" && '*' !in it && '/' in it }
      ?: "application/octet-stream"
    val suffix = MimeTypeMap.getSingleton().getExtensionFromMimeType(mimeType)
    val name = safeName(displayName ?: suffix?.let { "Attachment.$it" } ?: "Attachment")
    val id = UUID.randomUUID().toString()
    val directory = attachmentDirectory(id)
    check(directory.mkdirs()) { "Could not create attachment directory." }
    val file = File(directory, name)
    try {
      resolver.openInputStream(uri)?.use { source ->
        file.outputStream().use { destination -> source.copyTo(destination) }
      } ?: error("Could not read attachment.")
      val preview = runCatching { makePreview(file, mimeType) }.getOrNull()
      return mapOf(
        "id" to id, "name" to name, "mimeType" to mimeType,
        "previewUri" to preview?.let { Uri.fromFile(it).toString() }
      )
    } catch (error: Exception) {
      directory.deleteRecursively()
      throw error
    }
  }

  private fun safeName(name: String): String {
    val clean = name.substringAfterLast('/').substringAfterLast('\\')
      .filterNot { it.isISOControl() }.trim().take(120)
    return clean.takeUnless { it.isBlank() || it == "." || it == ".." || it == ".preview.jpg" } ?: "Attachment"
  }

  private fun attachmentDirectory(id: String): File {
    require(UUID.fromString(id).toString() == id)
    return File(root, id)
  }

  private fun makePreview(file: File, mimeType: String): File? {
    val bitmap = when {
      mimeType == "application/pdf" -> pdfCover(file)
      Build.VERSION.SDK_INT >= 29 && mimeType.startsWith("video/") ->
        ThumbnailUtils.createVideoThumbnail(file, Size(480, 480), null)
      Build.VERSION.SDK_INT >= 28 && mimeType.startsWith("image/") ->
        ImageDecoder.decodeBitmap(ImageDecoder.createSource(file)) { decoder, info, _ ->
          val size = info.size
          val scale = (480.0 / maxOf(size.width, size.height)).coerceAtMost(1.0)
          decoder.setTargetSize((size.width * scale).roundToInt().coerceAtLeast(1),
            (size.height * scale).roundToInt().coerceAtLeast(1))
          decoder.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
        }
      mimeType.startsWith("image/") -> return file
      else -> null
    } ?: return null
    val preview = File(file.parentFile, ".preview.jpg")
    return try {
      preview.outputStream().use { check(bitmap.compress(Bitmap.CompressFormat.JPEG, 85, it)) }
      preview
    } finally {
      bitmap.recycle()
    }
  }

  private fun pdfCover(file: File): Bitmap? =
    ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY).use { descriptor ->
      PdfRenderer(descriptor).use { renderer ->
        if (renderer.pageCount == 0) return null
        renderer.openPage(0).use { page ->
          val scale = 480f / maxOf(page.width, page.height)
          val bitmap = Bitmap.createBitmap((page.width * scale).roundToInt().coerceAtLeast(1),
            (page.height * scale).roundToInt().coerceAtLeast(1), Bitmap.Config.ARGB_8888)
          bitmap.eraseColor(Color.WHITE)
          val transform = Matrix().apply { setScale(scale, scale) }
          page.render(bitmap, null, transform, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
          bitmap
        }
      }
    }
}
