import java.util.Collections;
import java.util.IdentityHashMap;
import java.util.Set;

/** Constraints check for every test input (run by prep verify-tests). */
class Validator {
    public static String validate(ListNode head) {
        Set<ListNode> seen = Collections.newSetFromMap(new IdentityHashMap<>());
        for (ListNode t = head; t != null; t = t.next) {
            if (!seen.add(t)) return "the list has a cycle";
            if (seen.size() > 5000) return "more than 5000 nodes";
            if (t.val < -5000 || t.val > 5000) return "value out of range: " + t.val;
        }
        return null;
    }
}
