# Mistakes Log

- (Record each mistake on one line: what went wrong -> what to do instead.)
- Hard-coded modern station codes (`CSMT`/`MMCT`) and `stopOrder: 4` conflicted with 2016 `datameet/railways` data (`CSTM`/`BCT`, `stopOrder: 16`) -> Always derive initial demo booking metadata and free seat IDs dynamically from the loaded dataset.

