package com.lingervox.codex;

import android.content.Intent;
import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(LaunchTagPlugin.class);
        LaunchTagPlugin.capture(getIntent());
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }
}
