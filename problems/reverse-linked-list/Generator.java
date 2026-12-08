import java.util.Random;

/** Random list of n values (prep verify-tests stress, prep gen-cases). */
class Generator {
    public static Object generate(Random rnd, int n) {
        int len = Math.min(n, 5000), r = rnd.nextBoolean() ? 3 : 5000;
        int[] vals = new int[len];
        for (int i = 0; i < len; i++) vals[i] = rnd.nextInt(2 * r + 1) - r;
        return new Object[] {vals};
    }
}
