import java.util.Random;

/** Random valid input of size n, often with runs and duplicates (prep verify-tests stress, prep gen-cases). */
class Generator {
    public static Object generate(Random rnd, int n) {
        int r = new int[] {4, 20, 1_000_000_000}[rnd.nextInt(3)];
        int[] nums = new int[n];
        for (int i = 0; i < n; i++) nums[i] = (int) (rnd.nextInt(2 * r + 1) - (long) r);
        return new Object[] {nums};
    }
}
