# Lowest Common Ancestor of a Binary Search Tree — notes

Topic: Trees · Difficulty: medium · https://leetcode.com/problems/lowest-common-ancestor-of-a-binary-search-tree/


## 2026-12-03
- Solved, 14/14, no hints. Stored p's search path in a set; walked toward q and kept the deepest marked node.
- O(h) time, O(h) space; h is n in the worst case. A BST is not balanced unless stated.
- Better: O(1) space. Walk from the root: both values smaller, go left; both larger, go right; otherwise this node is the answer.
- Slips: assumed balance for O(log n); two near-identical search loops; traced only when asked.
- Follow-up: identified the split point once asked to compare both values at one node.
