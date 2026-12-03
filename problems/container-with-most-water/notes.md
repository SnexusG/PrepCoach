# Container With Most Water — notes

Topic: Two Pointers · Difficulty: medium · https://leetcode.com/problems/container-with-most-water/


## 2026-12-02
- 14/14, no logged hints, but heavy steering to get past brute force O(n^2)/O(1).
- Approach: two pointers from both ends, move the shorter wall (both when equal). O(n) time, O(1) space.
- Key insight: the shorter wall's best partner is the farthest one, so after counting that pair it can be dropped; any better inner pair needs both walls taller because its width is smaller.
- Mistakes: complexity not stated with the plan; `ans` could start at 0.
- Follow-up (why discarding is safe): essentially right (said width gets "greater", meant smaller).
