import java.util.Random;

/** n random words, from a tiny alphabet so anagram groups form (prep verify-tests stress, prep gen-cases). */
class Generator {
    public static Object generate(Random rnd, int n) {
        int count = Math.max(1, n), letters = rnd.nextBoolean() ? 3 : 26, maxLen = rnd.nextBoolean() ? 4 : 100;
        String[] strs = new String[count];
        for (int i = 0; i < count; i++) {
            StringBuilder sb = new StringBuilder();
            int len = rnd.nextInt(maxLen + 1);
            for (int j = 0; j < len; j++) sb.append((char) ('a' + rnd.nextInt(letters)));
            strs[i] = sb.toString();
        }
        return new Object[] {strs};
    }
}
