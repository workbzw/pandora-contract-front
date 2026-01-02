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
    console.log(`\n📊 SBT 付款信息查询`);
    console.log("=".repeat(60));
    console.log(`合约地址: ${contractAddress}`);
    console.log(`用户地址: ${userAddress}`);
    console.log("=".repeat(60));
    
    const tokenIds = await contract.getTokensByOwner(userAddress);
    
    console.log(`\n该用户拥有的 Token ID: ${tokenIds.map((id: bigint) => id.toString()).join(", ")}`);
    console.log(`\n详细付款信息:\n`);
    
    for (let i = 0; i < tokenIds.length; i++) {
      const tokenId = tokenIds[i];
      const info = await contract.getPaymentInfo(tokenId);
      const rarity = await contract.getRarity(tokenId);
      const rarityName = rarity === 0 ? "N" : rarity === 1 ? "R" : "S";
      
      console.log(`Token ID ${tokenId.toString()}:`);
      console.log(`  付款人 (payer): ${info.payer}`);
      console.log(`  收款人 (recipient): ${info.recipient}`);
      console.log(`  SBT 拥有者 (owner): ${userAddress}`);
      console.log(`  金额: ${ethers.formatEther(info.amount)} BNB`);
      console.log(`  稀有度: ${rarityName}`);
      console.log(`  推荐码: ${info.referrer || "(无)"}`);
      console.log(`  时间: ${new Date(Number(info.timestamp) * 1000).toLocaleString()}`);
      console.log(`  描述: ${info.description || "(无)"}`);
      console.log("");
    }
    
    // 统计
    const payers = new Set<string>();
    const recipients = new Set<string>();
    tokenIds.forEach(async (tokenId: bigint) => {
      const info = await contract.getPaymentInfo(tokenId);
      payers.add(info.payer);
      recipients.add(info.recipient);
    });
    
    console.log("\n📋 统计信息:");
    console.log(`  付款人数量: ${new Set(Array.from({length: tokenIds.length}, async (_, i) => {
      const info = await contract.getPaymentInfo(tokenIds[i]);
      return info.payer;
    })).size}`);
    
  } catch (error: any) {
    console.error("❌ 查询失败:", error.message);
    console.error(error);
  }
}

main().catch(console.error);
