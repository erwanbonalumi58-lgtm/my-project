package com.xkirochat.app;

import android.webkit.JavascriptInterface;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Relais HTTP natif vers api.xkiro.com. Le WebView n'est pas soumis au CORS ici,
 * et le streaming SSE est exposé par polling (start / poll / cancel).
 */
public class XkiroBridge {
    private static final String API_ORIGIN = "https://api.xkiro.com";
    private final Map<String, StreamState> streams = new ConcurrentHashMap<>();

    private static class StreamState {
        volatile boolean done = false;
        volatile boolean cancelled = false;
        volatile int status = 0;
        volatile String error = null;
        volatile HttpURLConnection connection = null;
        final List<String> lines = new ArrayList<>();
    }

    /** Requête JSON simple (GET). Renvoie {"status":200,"body":"..."} ou status 0 en cas d'erreur réseau. */
    @JavascriptInterface
    public String request(String method, String path, String headersJson, String body) {
        JSONObject result = new JSONObject();
        HttpURLConnection connection = null;
        try {
            connection = open(method, path, headersJson, body);
            connection.setConnectTimeout(20000);
            connection.setReadTimeout(120000);
            int status = connection.getResponseCode();
            InputStream stream = status >= 400 ? connection.getErrorStream() : connection.getInputStream();
            String text = stream == null ? "" : readAll(stream);
            result.put("status", status);
            result.put("body", text);
        } catch (Exception error) {
            try {
                result.put("status", 0);
                result.put("body", errorMessage(error));
            } catch (Exception ignored) {
            }
        } finally {
            if (connection != null) connection.disconnect();
        }
        return result.toString();
    }

    /** Démarre un POST en streaming SSE et renvoie l'identifiant du flux. */
    @JavascriptInterface
    public String streamStart(String path, String headersJson, String body) {
        final String id = UUID.randomUUID().toString();
        final StreamState state = new StreamState();
        streams.put(id, state);

        Thread worker = new Thread(new Runnable() {
            @Override
            public void run() {
                HttpURLConnection connection = null;
                try {
                    connection = open("POST", path, headersJson, body);
                    connection.setConnectTimeout(20000);
                    connection.setReadTimeout(300000);
                    state.connection = connection;
                    int status = connection.getResponseCode();
                    state.status = status;
                    InputStream stream = status >= 400 ? connection.getErrorStream() : connection.getInputStream();
                    if (stream != null) {
                        BufferedReader reader = new BufferedReader(new InputStreamReader(stream, StandardCharsets.UTF_8));
                        String line;
                        while ((line = reader.readLine()) != null) {
                            synchronized (state.lines) {
                                state.lines.add(line);
                            }
                            if (state.cancelled) break;
                        }
                        reader.close();
                    }
                } catch (Exception error) {
                    if (!state.cancelled) state.error = errorMessage(error);
                } finally {
                    state.done = true;
                    if (connection != null) connection.disconnect();
                }
            }
        });
        worker.setDaemon(true);
        worker.start();
        return id;
    }

    /** Renvoie les nouvelles lignes SSE : {"events":[...],"done":false,"status":200,"error":null}. */
    @JavascriptInterface
    public String streamPoll(String id) {
        JSONObject result = new JSONObject();
        try {
            StreamState state = streams.get(id);
            if (state == null) {
                result.put("events", new JSONArray());
                result.put("done", true);
                result.put("status", 0);
                result.put("error", "Flux inconnu.");
                return result.toString();
            }
            JSONArray events = new JSONArray();
            synchronized (state.lines) {
                for (String line : state.lines) events.put(line);
                state.lines.clear();
            }
            result.put("events", events);
            result.put("done", state.done);
            result.put("status", state.status);
            result.put("error", state.error == null ? JSONObject.NULL : state.error);
            if (state.done) streams.remove(id);
        } catch (Exception ignored) {
        }
        return result.toString();
    }

    /** Coupe la connexion : xKiro arrête la génération et la facturation. */
    @JavascriptInterface
    public void streamCancel(String id) {
        final StreamState state = streams.remove(id);
        if (state == null) return;
        state.cancelled = true;
        final HttpURLConnection connection = state.connection;
        if (connection != null) {
            Thread closer = new Thread(new Runnable() {
                @Override
                public void run() {
                    connection.disconnect();
                }
            });
            closer.setDaemon(true);
            closer.start();
        }
    }

    private HttpURLConnection open(String method, String path, String headersJson, String body) throws Exception {
        URL url = new URL(API_ORIGIN + path);
        HttpURLConnection connection = (HttpURLConnection) url.openConnection();
        connection.setRequestMethod(method);
        connection.setInstanceFollowRedirects(false);
        connection.setUseCaches(false);
        if (headersJson != null && !headersJson.isEmpty()) {
            JSONObject headers = new JSONObject(headersJson);
            Iterator<String> keys = headers.keys();
            while (keys.hasNext()) {
                String key = keys.next();
                connection.setRequestProperty(key, headers.getString(key));
            }
        }
        if (body != null && !body.isEmpty()) {
            byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
            connection.setDoOutput(true);
            connection.setFixedLengthStreamingMode(bytes.length);
            OutputStream out = connection.getOutputStream();
            out.write(bytes);
            out.close();
        }
        return connection;
    }

    private static String readAll(InputStream stream) throws Exception {
        ByteArrayOutputStream buffer = new ByteArrayOutputStream();
        byte[] chunk = new byte[8192];
        int read;
        while ((read = stream.read(chunk)) != -1) {
            buffer.write(chunk, 0, read);
        }
        stream.close();
        return new String(buffer.toByteArray(), StandardCharsets.UTF_8);
    }

    private static String errorMessage(Throwable error) {
        String message = error.getMessage();
        if (message == null || message.isEmpty()) return error.getClass().getSimpleName();
        return message;
    }
}
