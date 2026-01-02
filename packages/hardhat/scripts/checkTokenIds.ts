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
    console.log(`\n📊 Token ID 检查`);
    console.log("=".repeat(60));
    console.log(`合约地址: ${contractAddress}`);
    console.log(`总供应量: ${totalSupply}`);
    console.log("=".repeat(60));
    
    console.log("\n🔍 检查所有 Token ID:");
    const allTokenIds: bigint[] = [];
    
    // 从 1 开始检查到 totalSupply
    for (let i = 1; i <= Number(totalSupply); i++) {
      try {
        const exists = await contract.exists(i);
        if (exists) {
          const owner = await contract.ownerOf(i);
          const rarity = await contract.getRarity(i);
          const rarityName = rarity === 0 ? "N" : rarity === 1 ? "R" : "S";
          console.log(`  Token ID ${i}: 存在, 拥有者: ${owner}, 稀有度: ${rarityName}`);
          allTokenIds.push(BigInt(i));
        } else {
          console.log(`  Token ID ${i}: ❌ 不存在`);
        }
      } catch (error: any) {
        console.log(`  Token ID ${i}: ❌ 查询失败 - ${error.message}`);
      }
    }
    
    console.log("\n📋 存在的 Token ID 列表:");
    console.log(allTokenIds.join(", "));
    
    // 检查是否有缺失的 ID
    const missingIds: number[] = [];
    for (let i = 1; i <= Number(totalSupply); i++) {
      if (!allTokenIds.includes(BigInt(i))) {
        missingIds.push(i);
      }
    }
    
    if (missingIds.length > 0) {
      console.log(`\n⚠️  缺失的 Token ID: ${missingIds.join(", ")}`);
    } else {
      console.log(`\n✅ 所有 Token ID 都是连续的`);
    }
    
  } catch (error: any) {
    console.error("❌ 查询失败:", error.message);
  }
}

main().catch(console.error);
