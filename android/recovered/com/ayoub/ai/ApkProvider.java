package com.ayoub.ai;

/* loaded from: classes.dex */
public class ApkProvider extends android.content.ContentProvider {
    public static final java.lang.String AUTHORITY = "com.ayoub.ai.updates";

    @Override // android.content.ContentProvider
    public boolean onCreate() {
        return true;
    }

    private java.io.File resolve(android.net.Uri uri) {
        java.lang.String lastPathSegment = uri.getLastPathSegment();
        if (lastPathSegment == null || lastPathSegment.contains("/") || lastPathSegment.contains("..") || !lastPathSegment.endsWith(".apk")) {
            return null;
        }
        return new java.io.File(getContext().getCacheDir(), lastPathSegment);
    }

    @Override // android.content.ContentProvider
    public android.os.ParcelFileDescriptor openFile(android.net.Uri uri, java.lang.String str) throws java.io.FileNotFoundException {
        java.io.File resolve = resolve(uri);
        if (resolve == null || !resolve.exists()) {
            throw new java.io.FileNotFoundException("no such apk");
        }
        return android.os.ParcelFileDescriptor.open(resolve, 268435456);
    }

    @Override // android.content.ContentProvider
    public java.lang.String getType(android.net.Uri uri) {
        return "application/vnd.android.package-archive";
    }

    @Override // android.content.ContentProvider
    public android.database.Cursor query(android.net.Uri uri, java.lang.String[] strArr, java.lang.String str, java.lang.String[] strArr2, java.lang.String str2) {
        return null;
    }

    @Override // android.content.ContentProvider
    public android.net.Uri insert(android.net.Uri uri, android.content.ContentValues contentValues) {
        return null;
    }

    @Override // android.content.ContentProvider
    public int delete(android.net.Uri uri, java.lang.String str, java.lang.String[] strArr) {
        return 0;
    }

    @Override // android.content.ContentProvider
    public int update(android.net.Uri uri, android.content.ContentValues contentValues, java.lang.String str, java.lang.String[] strArr) {
        return 0;
    }
}
