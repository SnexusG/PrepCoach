import java.util.Random;

/** Random valid input of size n (prep verify-tests stress, prep gen-cases). */
class Generator {
    public static Object generate(Random rnd, int n) {
        int len = Math.max(2, n);
        int r = new int[] {3, 10, 10_000}[rnd.nextInt(3)];
        int[] h = new int[len];
        for (int i = 0; i < len; i++) h[i] = rnd.nextInt(r + 1);
        return new Object[] {h};
    }
}
