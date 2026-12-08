import java.util.Random;

/** Random valid input of size n: mostly +-1, some zeros and bigger factors within the int budget (prep verify-tests stress, prep gen-cases). */
class Generator {
    public static Object generate(Random rnd, int n) {
        int len = Math.max(2, n);
        int[] nums = new int[len];
        double zero = rnd.nextInt(3) == 0 ? 0.15 : 0, big = rnd.nextDouble() * 0.5;
        double budget = 30; // log2 of the largest allowed |product|; the whole product bounds every prefix and suffix
        for (int i = 0; i < len; i++) {
            int v = rnd.nextBoolean() ? 1 : -1;
            if (rnd.nextDouble() < zero) v = 0;
            else if (rnd.nextDouble() < big) {
                int f = 2 + rnd.nextInt(29);
                if (Math.log(f) / Math.log(2) <= budget) { budget -= Math.log(f) / Math.log(2); v *= f; }
            }
            nums[i] = v;
        }
        return new Object[] {nums};
    }
}
