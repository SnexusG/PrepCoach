# Longest Substring Without Repeating Characters — notes

Topic: Sliding Window · Difficulty: medium · https://leetcode.com/problems/longest-substring-without-repeating-characters/


## 2026-12-03
- Solved, 16/16, no hints. Sliding window with a last-seen position array (`int[256]`, -1 = unseen).
- O(n) time, O(1) space, stated unprompted. Optimal.
- Slip: for a HashMap the check is `containsKey`, not `contains`. `get` returns null for a missing key.
- Cleanup: removed the empty-string and first-char special cases. `startIdx = 0` reads better than -1, and `ans` can just start at 0.
- Key insight: only jump the left edge if the last occurrence is inside the window.
- Next time: give the plan before coding.
