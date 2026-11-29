Contingent mode refers to a set of features that take advantage of the fact that some routes differ at the end, but start the same way. This means that if two routes that start the same way each have about the same distribution as a third that doesn't, taking the routes with a common prefix is the faster choice. This is because, as you approach the point of divergence, you get more data (a tighter distribution) about the two routes, allowing you to choose which route will result in a sooner arrival. If you took the other route, you wouldn't have any choice. It's kind of like the Monty Hall problem. In order to take advantage of this fact, Contingent mode must actively work with the user to help the user decide which route to take as they reach the divergence point.

I'm trying to work out the probability theory of this insight below:

There are three arrival distributions: A, B, and C.

At the start of the trip, A, B, C are independently { 20: .25, 21: .25, 22: .25, 23: .25 }

A and B have a common prefix and diverge at a certain point (say, at a transfer from 66 to 39, around minute 10, but with some potential variation.)

At the divergence point, let's say A and B now differ.

A is { 20: .5, 21: .5 }
B is { 22: .5, 23: .5 }

The user should take route A, and does. They arrive at minute 21.

Okay - now let's start at the beginning. What is the arrival distribution for the user who uses Contingent on A and B. (i.e., ride A and B to the divergence point, then decide to take A or B.)

## **Contingent with p**

`p` represents the probability that Contingent correctly identifies and chooses the faster suffix at the divergence point.

- `p = 1`: Always chooses the faster suffix (perfect information).
- `p = 0.5`: No useful information; chooses randomly.
- `p = 0`: Always chooses the slower suffix.

Assume independence between the two suffixes' arrival times.

### **1. Calculate divergence distribution**

`D = dist(common_prefix_route, initial_distribution)`

### **2. Calculate conditional suffix distributions**

For every time `d` in the support of `D`:

- `A_d = dist(suffix_a, pointMass(d))`
- `B_d = dist(suffix_b, pointMass(d))`

These represent destination arrival distributions conditional on reaching divergence at time `d`.

### **3. Calculate best and worst outcomes**

Construct a joint distribution of `A_d` and `B_d`:

For every pair of supports `a`, `b`, assign probability:

`P(a, b) = P_A_d(a) * P_B_d(b)`

Then collapse the joint distribution into two distributions:

- `Best_d`: Distribution of `min(a, b)`.
- `Worst_d`: Distribution of `max(a, b)`.

Add probabilities when multiple pairs produce the same resulting support.

### **4. Apply p**

`Contingent_d = p * Best_d + (1-p) * Worst_d`

This is the destination arrival distribution conditional on reaching divergence at time `d`.

### **5. Combine across divergence times**

`Contingent = sum over d: P_D(d) * Contingent_d`

This produces the final destination arrival PMF.

The route-level function `contingent_arrival(common_prefix_route, suffix_a, suffix_b, p, start)` starts the common prefix at `mins(start)` and solves each suffix from a point mass at its divergence time. It returns `{ arrival, errors }`; probability mass missing from `arrival` represents a route that failed to produce a finite destination arrival.

## **Fast joint distribution using CDFs**

Instead of explicitly constructing the joint distribution, calculate its minimum and maximum distributions using CDFs.

For each support point `t` in the sorted union of the two supports:

**Minimum:**

`CDF_min(t) = 1 - (1 - CDF_A_d(t)) * (1 - CDF_B_d(t))`

**Maximum:**

`CDF_max(t) = CDF_A_d(t) * CDF_B_d(t)`

Use `cdfAt` to obtain the input CDFs, then difference consecutive CDF values to recover the resulting PMFs.

This avoids the O(n\*m) explicit joint-distribution construction.