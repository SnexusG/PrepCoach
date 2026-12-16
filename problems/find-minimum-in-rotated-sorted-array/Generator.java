import java.util.*;

class Generator {
    public static Object generate(Random rnd, int n) {
        int len = Math.max(1, Math.min(5000, n));
        int lo = rnd.nextBoolean() ? -5000 : -len / 2 - 3;
        int range = rnd.nextBoolean() ? 10001 : Math.min(10001, len + 5);
        range = Math.max(range, len);
        Set<Integer> set = new TreeSet<>();
        while (set.size() < len) set.add(Math.max(-5000, Math.min(5000 - range + 1, lo)) + rnd.nextInt(range));
        int[] sorted = new int[len];
        int k = 0;
        for (int x : set) sorted[k++] = x;
        int rot = rnd.nextInt(5) == 0 ? (rnd.nextBoolean() ? 0 : len - 1) : rnd.nextInt(len + 1);
        int[] nums = new int[len];
        for (int i = 0; i < len; i++) nums[i] = sorted[(i + rot) % len];
        return new Object[] {nums};
    }
}
