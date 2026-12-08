import java.util.Random;

/** Random valid input of size n (prep verify-tests stress, prep gen-cases). */
class Generator {
    public static Object generate(Random rnd, int n) {
        int len = Math.max(3, n);
        int r = new int[] {2, 5, 100_000}[rnd.nextInt(3)]; // small ranges make triplets and duplicates likely
        int[] nums = new int[len];
        for (int i = 0; i < len; i++) nums[i] = rnd.nextInt(2 * r + 1) - r;
        return new Object[] {nums};
    }
}
