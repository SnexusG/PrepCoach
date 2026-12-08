import java.util.*;

/** A shuffled solved grid with cells removed (sometimes one changed), or n*3 random digits (prep verify-tests stress, prep gen-cases). */
class Generator {
    public static Object generate(Random rnd, int n) {
        char[][] b = new char[9][9];
        for (char[] row : b) Arrays.fill(row, '.');
        if (rnd.nextBoolean()) {
            for (int k = 0; k < n * 3; k++) b[rnd.nextInt(9)][rnd.nextInt(9)] = (char) ('1' + rnd.nextInt(9));
            return new Object[] {b};
        }
        List<Integer> digits = new ArrayList<>(List.of(1, 2, 3, 4, 5, 6, 7, 8, 9));
        Collections.shuffle(digits, rnd);
        int[] rows = shuffledLines(rnd), cols = shuffledLines(rnd);
        double keep = 0.2 + rnd.nextDouble() * 0.8;
        for (int r = 0; r < 9; r++)
            for (int c = 0; c < 9; c++) {
                int base = (rows[r] * 3 + rows[r] / 3 + cols[c]) % 9; // a valid pattern; shuffles keep it valid
                if (rnd.nextDouble() < keep) b[r][c] = (char) ('0' + digits.get(base));
            }
        if (rnd.nextBoolean()) b[rnd.nextInt(9)][rnd.nextInt(9)] = (char) ('1' + rnd.nextInt(9));
        return new Object[] {b};
    }

    /** Lines 0..8 shuffled within each band of three, and the bands shuffled. */
    static int[] shuffledLines(Random rnd) {
        List<Integer> bands = new ArrayList<>(List.of(0, 1, 2));
        Collections.shuffle(bands, rnd);
        int[] out = new int[9];
        int i = 0;
        for (int band : bands) {
            List<Integer> inBand = new ArrayList<>(List.of(0, 1, 2));
            Collections.shuffle(inBand, rnd);
            for (int x : inBand) out[i++] = band * 3 + x;
        }
        return out;
    }
}
