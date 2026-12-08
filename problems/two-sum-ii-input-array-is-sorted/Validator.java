/** Constraints check for every test input (run by prep verify-tests). */
class Validator {
    public static String validate(int[] numbers, int target) {
        if (numbers.length < 2 || numbers.length > 30_000) return "numbers.length must be 2..30000, got " + numbers.length;
        if (target < -1000 || target > 1000) return "target out of range: " + target;
        long[] count = new long[2001];
        for (int i = 0; i < numbers.length; i++) {
            if (numbers[i] < -1000 || numbers[i] > 1000) return "value out of range: " + numbers[i];
            if (i > 0 && numbers[i] < numbers[i - 1]) return "numbers is not sorted at index " + i;
            count[numbers[i] + 1000]++;
        }
        long pairs = 0; // index pairs i < j with numbers[i] + numbers[j] == target
        for (int v = -1000; v <= 1000; v++) {
            int w = target - v;
            if (w < v || w > 1000) continue;
            pairs += w == v ? count[v + 1000] * (count[v + 1000] - 1) / 2 : count[v + 1000] * count[w + 1000];
        }
        return pairs == 1 ? null : "expected exactly one solution, found " + pairs;
    }
}
