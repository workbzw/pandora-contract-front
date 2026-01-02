import { ethers } from "hardhat";
import { config } from "hardhat";
import * as fs from "fs";
import * as path from "path";

const abiPath = path.join(__dirname, "../../../PAYMENT_SBT_ABI.json");
const PaymentSBT_ABI = JSON.parse(fs.readFileSync(abiPath, "utf-8"));

async function main() {
  const networkName = process.argv[2] || "bscTestnet";
  const contractAddress = process.argv[3] || "0x01B659f7D7Db053e173aB6B9326389037a9E5ad7";
  
  const network = config.networks[networkName];
  
  if (!network || !("url" in network)) {
    console.error(`❌ 网络 ${networkName} 未配置`);
    return;
  }

  const provider = new ethers.JsonRpcProvider(network.url);
  const contract = new ethers.Contract(contractAddress, PaymentSBT_ABI, provider);

  try {
    const totalSupply = await contract.totalSupply();
    console.log(`\n📊 最近的 SBT 记录`);
    console.log("=".repeat(60));
    console.log(`合约地址: ${contractAddress}`);
    console.log(`总供应量: ${totalSupply}`);
    console.log("=".repeat(60));
    
    // 获取最近10个Token
    const recentCount = Math.min(10, Number(totalSupply));
    const startId = Number(totalSupply) - recentCount + 1;
    
    console.log(`\n最近 ${recentCount} 个 SBT (Token ID ${startId} - ${totalSupply}):\n`);
    
    for (let i = startId; i <= Number(totalSupply); i++) {
      try {
        const exists = await contract.exists(i);
        if (exists) {
          const owner = await contract.ownerOf(i);
          const rarity = await contract.getRarity(i);
          const rarityName = rarity === 0n ? "N" : rarity === 1n ? "R" : "S";
          const info = await contract.getPaymentInfo(i);
          
          console.log(`Token ID ${i}:`);
          console.log(`  拥有者: ${owner}`);
          console.log(`  稀有度: ${rarityName}`);
          console.log(`  付款人: ${info.payer}`);
          console.log(`  金额: ${ethers.formatEther(info.amount)} BNB`);
          console.log(`  时间: ${new Date(Number(info.timestamp) * 1000).toLocaleString()}`);
          console.log(`  描述: ${info.description || "(无)"}`);
          console.log("");
        }
      } catch (error: any) {
        console.log(`Token ID ${i}: ❌ 查询失败 - ${error.message}`);
      }
    }
    
    // 检查是否有相同时间戳的Token（可能是重复发放）
    console.log("\n检查是否有相同时间戳的Token（可能重复发放）:");
    const timestampMap = new Map<number, number[]>();
    
    for (let i = startId; i <= Number(totalSupply); i++) {
      try {
        const exists = await contract.exists(i);
        if (exists) {
          const info = await contract.getPaymentInfo(i);
          const timestamp = Number(info.timestamp);
          if (!timestampMap.has(timestamp)) {
            timestampMap.set(timestamp, []);
          }
          timestampMap.get(timestamp)!.push(i);
        }
      } catch (error: any) {
        // 忽略错误
      }
    }
    
    let hasDuplicates = false;
    timestampMap.forEach((tokenIds, timestamp) => {
      if (tokenIds.length > 1) {
        hasDuplicates = true;
        console.log(`  ⚠️  时间戳 ${timestamp} (${new Date(timestamp * 1000).toLocaleString()}): Token IDs ${tokenIds.join(", ")}`);
      }
    });
    
    if (!hasDuplicates) {
      console.log(`  ✅ 没有发现相同时间戳的Token`);
    }
    
  } catch (error: any) {
    console.error("❌ 查询失败:", error.message);
  }
}

main().catch(console.error);
