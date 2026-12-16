# House Robber II — notes

Topic: 1-D Dynamic Programming · Difficulty: medium · https://leetcode.com/problems/house-robber-ii/


## 2026-12-09
- Solved, 17/17, O(n) time and O(1) space; level-1 nudge used.
- Approach: max of the straight-street answer without the first house and without the last house.
- Mistake: rolling update written twice; a helper over a range [from, to], called twice, removes it.
- With "best up to here" instead of "best taking i", two variables are enough per pass.
- Follow-up: the one-house case works only because ans2 starts at nums[0]; make such cases explicit.
