import java.util.Random;

class Generator {
    public static Object generate(Random rnd, int n) {
        int len = Math.max(1, Math.min(100, n)), r = rnd.nextBoolean() ? 3 : 1000;
        int[] nums = new int[len];
        for (int i = 0; i < len; i++) nums[i] = rnd.nextInt(r + 1);
        return new Object[] {nums};
    }
}
