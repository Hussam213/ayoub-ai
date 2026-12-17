package com.ayoub.ai.app;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import android.view.View;
import android.widget.EditText;
import android.widget.TextView;

/** First run only: logo, one line, the two fields, the button. It never appears again once signed in. */
public class SignInActivity extends Activity {
    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        setContentView(R.layout.activity_signin);
        getWindow().getDecorView().setLayoutDirection(View.LAYOUT_DIRECTION_RTL);
        final EditText mail = (EditText) findViewById(R.id.mail);
        final EditText pass = (EditText) findViewById(R.id.pass);
        final TextView go = (TextView) findViewById(R.id.go);
        final TextView err = (TextView) findViewById(R.id.err);
        go.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) {
                final String m = mail.getText().toString().trim(), p = pass.getText().toString();
                if (m.length() == 0 || p.length() == 0) { err.setText(R.string.login_empty); return; }
                go.setEnabled(false); go.setText(R.string.working); err.setText("");
                new Thread(new Runnable() { @Override public void run() {
                    final String[] tok = ChatClient.signIn(m, p);
                    runOnUiThread(new Runnable() { @Override public void run() {
                        go.setEnabled(true); go.setText(R.string.login_go);
                        if (tok == null || tok[0].length() == 0) { err.setText(R.string.login_bad); return; }
                        Auth.save(SignInActivity.this, tok[0], tok[1]);
                        startActivity(new Intent(SignInActivity.this, MainActivity.class));
                        finish();
                    }});
                }}).start();
            }
        });
    }
}
