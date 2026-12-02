package kr.ai.qstory;

import android.content.Context;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * 활동 결과 내려받기용 인쇄 플러그인. 앱 WebView는 window.print()와 blob 내려받기를 못 해서,
 * 웹이 만든 인쇄용 HTML을 보이지 않는 WebView에 그린 뒤 안드로이드 인쇄창을 연다.
 * 인쇄창의 "PDF로 저장"을 고르면 PDF 파일로 남는다.
 */
@CapacitorPlugin(name = "QstoryPrint")
public class PrintPlugin extends Plugin {
    /** 인쇄가 끝나기 전에 WebView가 가비지 컬렉션되지 않게 붙잡아 둔다. */
    private WebView printView;

    @PluginMethod
    public void printHtml(PluginCall call) {
        String html = call.getString("html");
        String name = call.getString("name", "qstory");
        if (html == null || html.isEmpty()) {
            call.reject("html is required");
            return;
        }
        getActivity().runOnUiThread(() -> {
            WebView view = new WebView(getActivity());
            view.setWebViewClient(new WebViewClient() {
                private boolean printed = false;

                @Override
                public void onPageFinished(WebView webView, String url) {
                    if (printed) return;
                    printed = true;
                    PrintManager manager = (PrintManager) getActivity().getSystemService(Context.PRINT_SERVICE);
                    PrintAttributes attributes = new PrintAttributes.Builder()
                            .setMediaSize(PrintAttributes.MediaSize.ISO_A4)
                            .build();
                    manager.print(name, webView.createPrintDocumentAdapter(name), attributes);
                    call.resolve();
                }
            });
            printView = view;
            view.loadDataWithBaseURL("https://app.qstory.ai.kr/", html, "text/html", "utf-8", null);
        });
    }
}
