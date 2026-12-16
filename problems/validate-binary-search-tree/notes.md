# Validate Binary Search Tree — notes

Topic: Trees · Difficulty: medium · https://leetcode.com/problems/validate-binary-search-tree/


## 2026-12-17 — solved, outcome 0.76
- Approach: recursive DFS passing a lower and an upper bound (long) down; time O(n), space O(h).
- Mistakes: first claimed O(1) space (forgot the call stack); used non-strict comparisons, so equal values passed until prompted; confusing names and an unused alias for root.
- Needed steering for the initial bounds (long, since values cover the whole int range).
- Follow-ups: a chain of a million nodes gives a StackOverflowError (correct); proposed a queue for the iterative version, which needs bounds stored per entry (or an iterative in-order with a stack).
- Key insight: a node is constrained by all its ancestors, not just its parent.
