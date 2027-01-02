---
aside: false
prev: false
next: false
pageClass: qf-api-page
---

<script setup>
import { useData } from 'vitepress'
const { params } = useData()
</script>

<ApiShardIndex :shard-data="params.shardData" />
