import java.util.*;

/** Constraints check for every test input (run by prep verify-tests). */
class Validator {
    public static String validate(int[] nums, int k) {
        if (nums.length < 1 || nums.length > 100_000) return "nums.length must be 1..100000, got " + nums.length;
        Map<Integer, Integer> freq = new HashMap<>();
        for (int x : nums) {
            if (x < -10_000 || x > 10_000) return "value out of range: " + x;
            freq.merge(x, 1, Integer::sum);
        }
        if (k < 1 || k > freq.size()) return "k must be 1.." + freq.size() + ", got " + k;
        List<Integer> counts = new ArrayList<>(freq.values());
        counts.sort(Collections.reverseOrder());
        if (k < counts.size() && counts.get(k - 1).equals(counts.get(k))) return "the answer is not unique (a tie at the k-th frequency)";
        return null;
    }
}
