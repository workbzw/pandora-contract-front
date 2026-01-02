import { ethers } from "hardhat";
import { config } from "hardhat";
import * as fs from "fs";
import * as path from "path";

const abiPath = path.join(__dirname, "../../../PAYMENT_SBT_ABI.json");
const PaymentSBT_ABI = JSON.parse(fs.readFileSync(abiPath, "utf-8"));

async function main() {
  const networkName = process.argv[2] || "bscTestnet";
  const contractAddress = process.argv[3] || "0x45fC72de5Eb560Da642b59Df865322ca5286ae17";
  const newMinterAddress = process.argv[4] || "0x316fb57Ae002066A406C649c42Ed33d04aC0c8f2";
  
  const network = config.networks[networkName];
  
  if (!network || !("url" in network)) {
    console.error(`❌ 网络 ${networkName} 未配置`);
    return;
  }

  // 使用环境变量中的私钥或默认账户
  const privateKey = process.env.PRIVATE_KEY || "";
  if (!privateKey) {
    console.error("❌ 请设置 PRIVATE_KEY 环境变量（当前授权地址的私钥）");
    return;
  }

  const provider = new ethers.JsonRpcProvider(network.url);
  const wallet = new ethers.Wallet(privateKey, provider);
  const contract = new ethers.Contract(contractAddress, PaymentSBT_ABI, wallet);

  try {
    console.log("\n📋 转移授权铸造者权限");
    console.log("=".repeat(60));
    console.log(`合约地址: ${contractAddress}`);
    console.log(`当前授权地址: ${wallet.address}`);
    console.log(`新授权地址: ${newMinterAddress}`);
    console.log("=".repeat(60));
    
    // 检查当前授权地址
    const currentMinter = await contract.authorizedMinter();
    if (currentMinter.toLowerCase() !== wallet.address.toLowerCase()) {
      console.error(`❌ 当前授权地址不匹配！`);
      console.error(`   合约中的授权地址: ${currentMinter}`);
      console.error(`   使用的钱包地址: ${wallet.address}`);
      return;
    }
    
    console.log("\n⏳ 发送交易...");
    const tx = await contract.transferMinterRole(newMinterAddress);
    console.log(`📤 交易哈希: ${tx.hash}`);
    
    console.log("⏳ 等待确认...");
    const receipt = await tx.wait();
    console.log(`✅ 交易已确认，区块号: ${receipt.blockNumber}`);
    
    // 验证新授权地址
    const newMinter = await contract.authorizedMinter();
    console.log(`\n✅ 权限转移成功！`);
    console.log(`   新的授权地址: ${newMinter}`);
  } catch (error: any) {
    console.error("❌ 转移失败:", error.message);
    if (error.reason) {
      console.error("   原因:", error.reason);
    }
  }
}

main().catch(console.error);
