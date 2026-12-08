import java.util.Random;

/** Random string of length n over a small or full printable alphabet (prep verify-tests stress, prep gen-cases). */
class Generator {
    public static Object generate(Random rnd, int n) {
        int letters = new int[] {2, 4, 95}[rnd.nextInt(3)];
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < n; i++) sb.append((char) (letters == 95 ? 32 + rnd.nextInt(95) : 'a' + rnd.nextInt(letters)));
        return new Object[] {sb.toString()};
    }
}
