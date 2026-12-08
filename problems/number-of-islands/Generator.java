import java.util.Random;

/** Random grid of n rows (and 1..n columns) at a random land density (prep verify-tests stress, prep gen-cases). */
class Generator {
    public static Object generate(Random rnd, int n) {
        int m = Math.max(1, Math.min(n, 300)), cols = 1 + rnd.nextInt(m);
        double land = rnd.nextDouble();
        char[][] grid = new char[m][cols];
        for (char[] row : grid) for (int c = 0; c < cols; c++) row[c] = rnd.nextDouble() < land ? '1' : '0';
        return new Object[] {grid};
    }
}
