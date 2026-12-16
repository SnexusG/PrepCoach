# Find Minimum In Rotated Sorted Array — notes

Topic: Binary Search · Difficulty: medium · https://leetcode.com/problems/find-minimum-in-rotated-sorted-array/


## 2026-12-09 — outcome 0.81
- Started with a linear scan; reached binary search after "can you do better?". First rule (compare mid with left only) failed on the unrotated array; fixed after a counterexample.
- Own insight: if nums[l] < nums[r] the window is sorted, so the answer is nums[l].
- Final code: O(log n) time, O(1) space, 17/17. Has a dead branch and a redundant `ans` setup.
- Did not restate the rules or raise edge cases before planning (probe #5 slip).
- Follow-up (duplicates): said it would still work; traced [2,0,2,2,2] and found the else branch wrongly assumes `!(nums[l] < nums[r])` means rotated. Worst case becomes O(n).
