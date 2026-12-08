# House Robber — notes

Topic: 1-D Dynamic Programming · Difficulty: medium · https://leetcode.com/problems/house-robber/


## 2026-12-07
- 15/15, memoized top-down: best(i) = nums[i] + max(best(i+2), best(i+3)); answer max(best(0), best(1)). O(n) time, O(n) space.
- Cost of memoized recursion = distinct states x work per state; space = memo + deepest call stack.
- Better space: loop from the last house backwards keeping only the next three results: O(1).
- Dropping the memo does not give O(1): the stack is still O(n) and time becomes exponential. A small n limit does not make O(n) count as O(1).
- Code: the fixed int[101] field ties the class to the constraint; size it from nums.length.
