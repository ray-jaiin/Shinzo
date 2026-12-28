package in.afterhours.pilot;

import java.net.URI;

// No external intent extra or website parameter supplies the start address.
final class PilotSite {
    static final String HOST = "afterhours-7kml.onrender.com";
    static final String ORIGIN = "https://" + HOST;
    static final String START = ORIGIN + "/?launch=1";

    static boolean allowed(String url) {
        if (url == null) return false;
        try {
            URI uri = URI.create(url);
            return "https".equals(uri.getScheme()) && HOST.equals(uri.getRawAuthority())
                && HOST.equals(uri.getHost()) && uri.getRawUserInfo() == null;
        } catch (IllegalArgumentException invalid) {
            return false;
        }
    }

    static boolean image(String type) {
        return "image/jpeg".equals(type) || "image/png".equals(type) || "image/webp".equals(type);
    }
}
