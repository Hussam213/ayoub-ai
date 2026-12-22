# Signing identity for the router app (com.ayoub.router)

A separate app from Aybo: it has its own package name and its own certificate.
Android only installs an update signed with the same certificate, so this identity must be reused
for every future build of `com.ayoub.router`.

- Owner: `CN=HUSSAM AYOUB, O=Aybo, C=EG`
- Certificate SHA-256: `3cfa4b0556823bd3dc817f65952869f608cae6f8793526c4f1fe78da3df2e865`
- router-1.2.apk sha256: `937ed5fe01f4e8076ce9349474ae4009c88e460c3db53a57b54d41c2cff188d1` (430946 bytes)
- Keystore: PKCS12, alias `router`, RSA 2048, valid 10000 days.
- The keystore and its passphrase are NOT in this repository. They are stored as base64/passphrase
  in the vault entries "Router app signing keystore" and "Router app signing keystore passphrase";
  a copy also lives in the build workspace at `/workspace/routerapp/keystore.jks` + `keystore.pass`.
- Build (no gradle, no paid services): aapt2 -> javac (JDK 17, -source 8, android.jar 35) -> d8
  (min-api 23) -> zipalign -> apksigner. See `router/BUILD.md`.
