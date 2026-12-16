# Find Minimum in Rotated Sorted Array

**Medium** · [Original](https://leetcode.com/problems/find-minimum-in-rotated-sorted-array/)

An array of **distinct** integers was sorted in ascending order and then rotated: some number of elements (possibly
zero) were moved from the front to the back, keeping their order. For example, `[0,1,2,4,5,6,7]` rotated by 3 becomes
`[4,5,6,7,0,1,2]`.

Given such an array `nums`, return its smallest element.
Your algorithm must run in **O(log n)** time.

## Constraints
- `1 <= nums.length <= 5000`
- `-5000 <= nums[i] <= 5000`
- all values are distinct
- `nums` is a sorted ascending array rotated between `0` and `nums.length` times

## Examples
**Example 1**
```
Input:  nums = [3,4,5,1,2]
Output: 1
```

**Example 2**
```
Input:  nums = [4,5,6,7,0,1,2]
Output: 0
```

**Example 3**
```
Input:  nums = [11,13,15,17]
Output: 11
```

## Signature
```java
public int findMin(int[] nums)
```
