import java.util.Random;

/** Random valid input of size n (prep verify-tests stress, prep gen-cases). */
class Generator {
    public static Object generate(Random rnd, int n) {
        int len = Math.max(1, Math.min(n, 100)), r = rnd.nextBoolean() ? 5 : 400;
        int[] nums = new int[len];
        for (int i = 0; i < len; i++) nums[i] = rnd.nextInt(r + 1);
        return new Object[] {nums};
    }
}
