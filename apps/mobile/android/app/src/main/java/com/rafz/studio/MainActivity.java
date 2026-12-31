package com.rafz.studio;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;
import com.rafz.studio.plugins.RafzInstallerPlugin;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(RafzInstallerPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
