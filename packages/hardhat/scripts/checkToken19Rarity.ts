import { ethers } from "hardhat";
import { config } from "hardhat";
import * as fs from "fs";
import * as path from "path";

const abiPath = path.join(__dirname, "../../../PAYMENT_SBT_ABI.json");
const PaymentSBT_ABI = JSON.parse(fs.readFileSync(abiPath, "utf-8"));

async function main() {
  const networkName = process.argv[2] || "bscTestnet";
  const contractAddress = process.argv[3] || "0x01B659f7D7Db053e173aB6B9326389037a9E5ad7";
  const tokenId = process.argv[4] || "19";
  
  const network = config.networks[networkName];
  
  if (!network || !("url" in network)) {
    console.error(`❌ 网络 ${networkName} 未配置`);
    return;
  }

  const provider = new ethers.JsonRpcProvider(network.url);
  const contract = new ethers.Contract(contractAddress, PaymentSBT_ABI, provider);

  try {
    console.log(`\n📊 Token ${tokenId} 稀有度查询`);
    console.log("=".repeat(60));
    console.log(`合约地址: ${contractAddress}`);
    console.log(`Token ID: ${tokenId}`);
    console.log("=".repeat(60));
    
    // 查询稀有度（返回数字）
    const rarityNumber = await contract.getRarity(tokenId);
    console.log(`\n稀有度（数字）: ${rarityNumber}`);
    console.log(`稀有度类型: ${typeof rarityNumber}`);
    
    // 查询付款信息（包含稀有度）
    const paymentInfo = await contract.getPaymentInfo(tokenId);
    console.log(`\n付款信息中的稀有度（数字）: ${paymentInfo.rarity}`);
    console.log(`付款信息中的稀有度类型: ${typeof paymentInfo.rarity}`);
    
    // 映射到名称
    const rarityNames = ["N", "R", "S"];
    const rarityName = rarityNumber < 3 ? rarityNames[Number(rarityNumber)] : "未知";
    const paymentRarityName = paymentInfo.rarity < 3 ? rarityNames[Number(paymentInfo.rarity)] : "未知";
    
    console.log(`\n📋 结果:`);
    console.log(`  getRarity() 返回: ${rarityNumber} -> ${rarityName}`);
    console.log(`  paymentInfo.rarity: ${paymentInfo.rarity} -> ${paymentRarityName}`);
    
    // 检查是否一致
    if (Number(rarityNumber) !== Number(paymentInfo.rarity)) {
      console.log(`\n⚠️  警告：两个方法返回的稀有度不一致！`);
    } else {
      console.log(`\n✅ 两个方法返回的稀有度一致`);
    }
    
  } catch (error: any) {
    console.error("❌ 查询失败:", error.message);
  }
}

main().catch(console.error);
