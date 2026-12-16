# House Robber II

**Medium** · [Original](https://leetcode.com/problems/house-robber-ii/)

A burglar is planning to rob houses on a street that forms a **circle**. `nums[i]` is the amount of money in house `i`.
Because the street is circular, the first and last houses are neighbours.

Robbing two neighbouring houses on the same night sets off the alarm. Return the largest total amount that can be
taken without setting it off.

## Constraints
- `1 <= nums.length <= 100`
- `0 <= nums[i] <= 1000`

## Examples
**Example 1**
```
Input:  nums = [2,3,2]
Output: 3
```
Houses 0 and 2 are neighbours, so they can't both be robbed.

**Example 2**
```
Input:  nums = [1,2,3,1]
Output: 4
```
Rob houses 0 and 2: 1 + 3 = 4.

**Example 3**
```
Input:  nums = [1,2,3]
Output: 3
```

## Signature
```java
public int rob(int[] nums)
```
