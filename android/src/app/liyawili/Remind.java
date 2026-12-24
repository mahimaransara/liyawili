package app.liyawili;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import java.util.Calendar;
import java.util.TimeZone;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Reminds of expiry dates, about 9 in the morning, 30, 7 and 1 days before and on the day.
 * It knows the dates and nothing else about the documents. One alarm is set at a time, so it costs no battery.
 */
public class Remind extends BroadcastReceiver {
    private static final String PREFS = "remind", CHANNEL = "expiry";
    private static final int HOUR = 9;
    private static final int[] BEFORE = {30, 7, 1, 0};
    private static final long DAY = 86400000L;

    /** The page's list: {days: ["2027-01-31", …], title, soon, today}. */
    static void set(Context c, String json) {
        // The person is in the app now and sees the dates there, so nothing up to this moment needs a reminder.
        prefs(c).edit().putString("list", json).putLong("done", doneBy(Calendar.getInstance())).apply();
        next(c);
    }

    @Override public void onReceive(Context c, Intent i) {
        String list = prefs(c).getString("list", null);
        if (list == null) return;
        try { notifyDue(c, new JSONObject(list)); } catch (JSONException | RuntimeException e) { /* a list this version can't read: the app sends a new one when opened */ }
        next(c);
    }

    private static SharedPreferences prefs(Context c) { return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE); }

    /** The number of a day, counted from 1970, whatever the time zone. */
    private static long day(int y, int m, int d) {
        Calendar u = Calendar.getInstance(TimeZone.getTimeZone("UTC"));
        u.clear();
        u.set(y, m, d);
        return u.getTimeInMillis() / DAY;
    }
    private static long day(Calendar c) { return day(c.get(Calendar.YEAR), c.get(Calendar.MONTH), c.get(Calendar.DAY_OF_MONTH)); }
    private static long day(String s) { return day(Integer.parseInt(s.substring(0, 4)), Integer.parseInt(s.substring(5, 7)) - 1, Integer.parseInt(s.substring(8, 10))); }
    /** The last day whose reminder time has passed. */
    private static long doneBy(Calendar now) { return day(now) - (now.get(Calendar.HOUR_OF_DAY) >= HOUR ? 0 : 1); }

    /** Shows one notification if a reminder came due since the last look, also one missed while the phone was off. */
    private static void notifyDue(Context c, JSONObject list) throws JSONException {
        Calendar now = Calendar.getInstance();
        long today = day(now), upTo = doneBy(now), done = Math.min(prefs(c).getLong("done", upTo), today), soonest = Long.MAX_VALUE;
        JSONArray days = list.getJSONArray("days");
        for (int i = 0; i < days.length(); i++) {
            long end = day(days.getString(i));
            for (int b : BEFORE) if (end - b > done && end - b <= upTo && end >= today) soonest = Math.min(soonest, end - today);
        }
        prefs(c).edit().putLong("done", upTo).apply();
        if (soonest == Long.MAX_VALUE) return;
        String title = list.getString("title"), text = soonest == 0 ? list.getString("today") : list.getString("soon").replace("{0}", String.valueOf(soonest));
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        Notification.Builder n;
        if (Build.VERSION.SDK_INT >= 26) {
            nm.createNotificationChannel(new NotificationChannel(CHANNEL, title, NotificationManager.IMPORTANCE_DEFAULT));
            n = new Notification.Builder(c, CHANNEL);
        } else n = new Notification.Builder(c);
        PendingIntent open = PendingIntent.getActivity(c, 0, new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        nm.notify(1, n.setSmallIcon(R.drawable.note).setColor(c.getColor(R.color.violet)).setContentTitle(title).setContentText(text)
            .setStyle(new Notification.BigTextStyle().bigText(text)).setContentIntent(open).setAutoCancel(true).build());
    }

    /** Sets the alarm for the next reminder, or none. */
    private static void next(Context c) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        PendingIntent me = PendingIntent.getBroadcast(c, 0, new Intent(c, Remind.class), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        am.cancel(me);
        Calendar at = Calendar.getInstance();
        long done = doneBy(at), today = day(at), first = Long.MAX_VALUE;
        try {
            JSONArray days = new JSONObject(prefs(c).getString("list", "{}")).optJSONArray("days");
            for (int i = 0; days != null && i < days.length(); i++) {
                long end = day(days.getString(i));
                for (int b : BEFORE) if (end - b > done) first = Math.min(first, end - b);
            }
        } catch (JSONException | RuntimeException e) { return; }
        if (first == Long.MAX_VALUE) return;
        at.add(Calendar.DAY_OF_MONTH, (int) (first - today));
        at.set(Calendar.HOUR_OF_DAY, HOUR);
        at.set(Calendar.MINUTE, 0);
        at.set(Calendar.SECOND, 0);
        am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at.getTimeInMillis(), me);
    }
}
