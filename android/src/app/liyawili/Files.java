package app.liyawili;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.File;
import java.io.FileNotFoundException;
import java.util.List;

/** Lends temporary files to the camera app or to the app the person shares with. */
public class Files extends ContentProvider {
    static final String CAMERA = "camera", SHARE = "share";

    /** An emptied folder in the cache, so old photos and PDFs do not stay on the phone. */
    static File freshDir(Context c, String kind) {
        File dir = new File(c.getCacheDir(), kind);
        File[] old = dir.listFiles();
        if (old != null) for (File f : old) f.delete();
        dir.mkdirs();
        return dir;
    }

    static Uri uri(String kind, String name) {
        return new Uri.Builder().scheme("content").authority("app.liyawili.files").appendPath(kind).appendPath(name).build();
    }

    private File file(Uri uri) throws FileNotFoundException {
        List<String> p = uri.getPathSegments();
        if (p.size() != 2 || !(p.get(0).equals(CAMERA) || p.get(0).equals(SHARE))
                || p.get(1).contains("/") || p.get(1).equals("..")) throw new FileNotFoundException();
        return new File(new File(getContext().getCacheDir(), p.get(0)), p.get(1));
    }

    @Override public boolean onCreate() { return true; }

    @Override public ParcelFileDescriptor openFile(Uri uri, String mode) throws FileNotFoundException {
        return ParcelFileDescriptor.open(file(uri), ParcelFileDescriptor.parseMode(mode));
    }

    @Override public String getType(Uri uri) {
        String p = String.valueOf(uri.getPath());
        return p.endsWith(".pdf") ? "application/pdf"
            : p.endsWith(".docx") ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document" : p.endsWith(".txt") ? "text/plain" : "image/jpeg";
    }

    @Override public Cursor query(Uri uri, String[] columns, String where, String[] args, String order) {
        if (columns == null) columns = new String[] {OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE};
        MatrixCursor out = new MatrixCursor(columns, 1);
        try {
            File f = file(uri);
            Object[] row = new Object[columns.length];
            for (int i = 0; i < columns.length; i++) {
                if (OpenableColumns.DISPLAY_NAME.equals(columns[i])) row[i] = f.getName();
                else if (OpenableColumns.SIZE.equals(columns[i])) row[i] = f.length();
            }
            out.addRow(row);
        } catch (FileNotFoundException e) { /* an empty answer */ }
        return out;
    }

    @Override public Uri insert(Uri uri, ContentValues values) { throw new UnsupportedOperationException(); }
    @Override public int delete(Uri uri, String where, String[] args) { throw new UnsupportedOperationException(); }
    @Override public int update(Uri uri, ContentValues values, String where, String[] args) { throw new UnsupportedOperationException(); }
}
