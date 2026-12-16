import java.util.*;

class Validator {
    public static String validate(int[] nums) {
        int n = nums.length;
        if (n < 1 || n > 5000) return "nums.length must be 1..5000, got " + n;
        Set<Integer> seen = new HashSet<>();
        for (int x : nums) {
            if (x < -5000 || x > 5000) return "value out of range: " + x;
            if (!seen.add(x)) return "duplicate value: " + x;
        }
        int drops = 0;
        for (int i = 0; i < n; i++) if (nums[i] > nums[(i + 1) % n]) drops++;
        if (n == 1) return null;
        if (drops != 1) return "not a rotation of a sorted array";
        return null;
    }
}
