package com.lokafusion.android

import android.app.Activity
import android.os.Bundle
import android.view.Gravity
import android.widget.TextView
import com.chaquo.python.Python
import com.chaquo.python.android.AndroidPlatform

class MainActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val view = TextView(this).apply {
            text = "LOKA Fusion - Python startup test"
            textSize = 18f
            gravity = Gravity.CENTER
        }
        setContentView(view)

        try {
            if (!Python.isStarted()) {
                Python.start(AndroidPlatform(this))
            }
            val result = Python.getInstance()
                .getModule("runtime_check")
                .callAttr("run")
                .toString()
            view.text = "LOKA Fusion\n\n$result"
        } catch (error: Exception) {
            view.text = "Python startup failed\n\n${error}"
        }
    }
}
