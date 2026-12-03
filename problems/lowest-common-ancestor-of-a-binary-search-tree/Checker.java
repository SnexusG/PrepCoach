import java.util.*;

public class Checker {
    // The returned node is identified by its value (values are unique).
    public static String check(Object input, Object actual, Object expected) {
        List<?> a = (List<?>) actual;
        if (a.isEmpty()) return "returned null";
        long got = ((Number) a.get(0)).longValue(), want = ((Number) expected).longValue();
        return got == want ? null : "expected node " + want + ", got node " + got;
    }
}
