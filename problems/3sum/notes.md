# 3Sum — notes

Topic: Two Pointers · Difficulty: medium · https://leetcode.com/problems/3sum/


## 2026-12-01 — abandoned
Got to 14/18 with sort + count map; stuck on map counts drifting out of sync when the dedupe skip loops advanced i/j. Hint level 1 used. Retry: hand-trace a tiny input first.

## 2026-12-01 — submitted (attempt #9), outcome 0.41, 6/18
- Approach: sort, two loops, count map of values ahead; O(n^2) time, O(n) space (map copied per i).
- Dedupe idea (sort, skip equal neighbours) needed a level-1 nudge.
- Mistake: skip loops mutate i/j and the map together; counts desync, final version crashes (index out of bounds) on [0,1,1]. Reached 14/18 earlier before later edits.
- Insight: hand-trace a 3-element input with repeats before coding; avoid changing loop variables inside the body.
- Retry: sorted array, fix i, then shrink a left/right pair, skipping equal values (O(n^2), O(1) extra).

## 2026-12-02 (review)
- 18/18. First submit: sort + binary search for the third value, O(n^2 log n) (first stated as O(n^2)).
- Follow-up: fixing one element leaves a target-sum pair search on a sorted array; rewrote with two pointers, O(n^2).
- Dedupe: skip repeated i, and skip repeated j after a match.
- Watch: count every operation inside the loops before quoting the total; remove debug prints before submitting.
- Key insight: reduce 3Sum to 2Sum on the sorted remainder.
