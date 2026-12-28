package in.afterhours.pilot;
public class SiteChecks {
    public static void main(String[] args) {
        String url = PilotSite.ORIGIN;
        String[] yes = {PilotSite.START, url + "/access",url + "/wall?sort=new", url + "/api/scene"};
        String[] no = {null, "", "/wall", "http://" + PilotSite.HOST, url + ".invalid",url + "@example.org",
            "https://bad@" + PilotSite.HOST, url + ":7777", "https://example.org/?next=" + url,
            "file:///data/local", "content://app", "javascript:alert(1)", "https://bad host"};
        for(String s:yes) if(!PilotSite.allowed(s)) throw new AssertionError(s);
        for(String s:no) if(PilotSite.allowed(s)) throw new AssertionError(s);
        for(String s:new String[]{"image/jpeg","image/png","image/webp"})
            if(!PilotSite.image(s)) throw new AssertionError(s);
        for(String s:new String[]{null,"image/svg+xml","text/html","image/gif"})
            if(PilotSite.image(s)) throw new AssertionError(s);
        System.out.println((yes.length+no.length+7)+" URL and image policy checks passed");
    }
}
