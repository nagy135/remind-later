package tech.infiniter.remindmedia

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import expo.modules.core.interfaces.Package
import expo.modules.core.interfaces.ReactActivityLifecycleListener

internal data class IncomingShare(val text: String?, val files: List<Uri>, val mimeType: String?)

internal object ShareInbox {
  private val pending = ArrayDeque<IncomingShare>()

  @Volatile
  var onShare: (() -> Unit)? = null

  @Suppress("DEPRECATION")
  fun receive(intent: Intent?) {
    if (intent == null || intent.action !in listOf(Intent.ACTION_SEND, Intent.ACTION_SEND_MULTIPLE)) return
    val files = linkedSetOf<Uri>()
    val texts = linkedSetOf<String>()
    runCatching { intent.getCharSequenceExtra(Intent.EXTRA_TEXT)?.toString() }
      .getOrNull()?.takeIf { it.isNotBlank() }?.let(texts::add)
    runCatching {
      if (intent.action == Intent.ACTION_SEND_MULTIPLE) {
        files.addAll(intent.getParcelableArrayListExtra<Uri>(Intent.EXTRA_STREAM).orEmpty())
      } else {
        intent.getParcelableExtra<Uri>(Intent.EXTRA_STREAM)?.let(files::add)
      }
    }
    intent.clipData?.let { clips ->
      for (index in 0 until clips.itemCount) {
        val clip = clips.getItemAt(index)
        clip.uri?.let(files::add)
        clip.text?.toString()?.takeIf { it.isNotBlank() }?.let(texts::add)
      }
    }
    val share = IncomingShare(texts.joinToString("\n").ifBlank { null }, files.toList(), intent.type)
    synchronized(pending) { pending.addLast(share) }
    onShare?.invoke()
  }

  fun take(): IncomingShare? = synchronized(pending) { pending.removeFirstOrNull() }
}

class SharePackage : Package {
  override fun createReactActivityLifecycleListeners(activityContext: Context): List<ReactActivityLifecycleListener> =
    listOf(object : ReactActivityLifecycleListener {
      override fun onCreate(activity: Activity?, savedInstanceState: Bundle?) {
        if (savedInstanceState == null) ShareInbox.receive(activity?.intent)
      }

      override fun onNewIntent(intent: Intent?): Boolean {
        ShareInbox.receive(intent)
        return false
      }
    })
}
