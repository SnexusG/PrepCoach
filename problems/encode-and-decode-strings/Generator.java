import java.util.ArrayList;
import java.util.List;
import java.util.Random;

/** n random strings, often made of the characters encodings trip on (prep verify-tests stress, prep gen-cases). */
class Generator {
    static final String TRICKY = "#0123456789,:;/\\ \n\t\"";

    public static Object generate(Random rnd, int n) {
        int count = Math.min(n, 200), maxLen = rnd.nextBoolean() ? 4 : 200;
        boolean tricky = rnd.nextBoolean();
        List<String> strs = new ArrayList<>();
        for (int i = 0; i < count; i++) {
            StringBuilder sb = new StringBuilder();
            int len = rnd.nextInt(maxLen + 1);
            for (int j = 0; j < len; j++) sb.append(tricky ? TRICKY.charAt(rnd.nextInt(TRICKY.length())) : (char) rnd.nextInt(256));
            strs.add(sb.toString());
        }
        return new Object[] {strs};
    }
}
