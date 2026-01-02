import { ethers } from "hardhat";
import { config } from "hardhat";
import * as fs from "fs";
import * as path from "path";

const abiPath = path.join(__dirname, "../../../PAYMENT_SBT_ABI.json");
const PaymentSBT_ABI = JSON.parse(fs.readFileSync(abiPath, "utf-8"));

async function main() {
  const networkName = process.argv[2] || "bscTestnet";
  const contractAddress = process.argv[3] || "0x01B659f7D7Db053e173aB6B9326389037a9E5ad7";
  const userAddress = process.argv[4] || "0x74cC09316deab81EE874839e1DA9E84Ec066369C";
  
  const network = config.networks[networkName];
  
  if (!network || !("url" in network)) {
    console.error(`❌ 网络 ${networkName} 未配置`);
    return;
  }

  const provider = new ethers.JsonRpcProvider(network.url);
  const contract = new ethers.Contract(contractAddress, PaymentSBT_ABI, provider);

  try {
    console.log(`\n📊 检查重复 SBT`);
    console.log("=".repeat(60));
    console.log(`合约地址: ${contractAddress}`);
    console.log(`用户地址: ${userAddress}`);
    console.log("=".repeat(60));
    
    // 获取用户的所有 Token ID
    const tokenIds = await contract.getTokensByOwner(userAddress);
    const balance = await contract.balanceOf(userAddress);
    
    console.log(`\n用户余额: ${balance}`);
    console.log(`Token ID 数量: ${tokenIds.length}`);
    console.log(`Token ID 列表: ${tokenIds.map((id: bigint) => id.toString()).join(", ")}`);
    
    // 检查是否有重复的 Token ID
    const tokenIdSet = new Set<string>();
    const duplicates: string[] = [];
    
    tokenIds.forEach((id: bigint) => {
      const idStr = id.toString();
      if (tokenIdSet.has(idStr)) {
        duplicates.push(idStr);
      } else {
        tokenIdSet.add(idStr);
      }
    });
    
    if (duplicates.length > 0) {
      console.log(`\n⚠️  发现重复的 Token ID: ${duplicates.join(", ")}`);
    } else {
      console.log(`\n✅ 没有发现重复的 Token ID`);
    }
    
    // 检查每个 Token 的拥有者
    console.log(`\n检查每个 Token 的拥有者:`);
    for (let i = 0; i < tokenIds.length; i++) {
      const tokenId = tokenIds[i];
      const owner = await contract.ownerOf(tokenId);
      const rarity = await contract.getRarity(tokenId);
      const rarityName = rarity === 0n ? "N" : rarity === 1n ? "R" : "S";
      const info = await contract.getPaymentInfo(tokenId);
      
      console.log(`  Token ID ${tokenId.toString()}:`);
      console.log(`    拥有者: ${owner}`);
      console.log(`    稀有度: ${rarityName}`);
      console.log(`    付款人: ${info.payer}`);
      console.log(`    时间: ${new Date(Number(info.timestamp) * 1000).toLocaleString()}`);
      
      if (owner.toLowerCase() !== userAddress.toLowerCase()) {
        console.log(`    ⚠️  拥有者不匹配！`);
      }
    }
    
    // 检查最近的 SBT 事件
    console.log(`\n检查最近的 SBTMinted 事件:`);
    const filter = contract.filters.SBTMinted(null, userAddress, null, null, null);
    const events = await contract.queryFilter(filter, -1000); // 查询最近1000个区块
    
    console.log(`找到 ${events.length} 个 SBTMinted 事件`);
    events.slice(-10).forEach((event: any) => {
      console.log(`  Token ID: ${event.args.tokenId.toString()}, 时间: ${new Date(Number(event.args.timestamp || 0) * 1000).toLocaleString()}`);
    });
    
  } catch (error: any) {
    console.error("❌ 查询失败:", error.message);
    console.error(error);
  }
}

main().catch(console.error);
