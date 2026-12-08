import java.util.*;

/** Sorted input of size n with exactly one pair summing to the target (prep verify-tests stress, prep gen-cases). */
class Generator {
    public static Object generate(Random rnd, int n) {
        int len = Math.max(2, n);
        for (int attempt = 0; attempt < 200; attempt++) { // random arrays, kept when one pair is unique
            int r = rnd.nextBoolean() ? 10 : 1000;
            int[] a = new int[len];
            for (int i = 0; i < len; i++) a[i] = rnd.nextInt(2 * r + 1) - r;
            Arrays.sort(a);
            int i = rnd.nextInt(len), j = (i + 1 + rnd.nextInt(len - 1)) % len;
            int target = a[i] + a[j];
            if (target >= -1000 && target <= 1000 && Validator.validate(a, target) == null) return new Object[] {a, target};
        }
        // fallback for big n: filler is 0 mod 4 and the pair is 1 mod 4, so only the pair sums to 2 mod 4
        int[] a = new int[len];
        a[0] = 4 * rnd.nextInt(100) + 1;
        a[1] = 4 * rnd.nextInt(100) - 399;
        for (int i = 2; i < len; i++) a[i] = 4 * (rnd.nextInt(501) - 250);
        int target = a[0] + a[1];
        Arrays.sort(a);
        return new Object[] {a, target};
    }
}
