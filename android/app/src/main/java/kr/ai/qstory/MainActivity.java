package kr.ai.qstory;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // 앱 안에 둔 플러그인은 super.onCreate 전에 등록해야 브리지가 만든다.
        registerPlugin(PrintPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
