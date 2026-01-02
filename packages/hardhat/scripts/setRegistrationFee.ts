import { ethers } from "ethers";
import hre from "hardhat";
import * as fs from "fs";
import * as path from "path";

/**
 * 设置 AgentStore 合约的注册费用
 * 使用方式: 
 *   1. 使用环境变量中的私钥和价格: 
 *      DEPLOYER_PRIVATE_KEY=your_private_key REGISTRATION_FEE=1.5 yarn hardhat run scripts/setRegistrationFee.ts --network bsc
 *   2. 使用默认账户和自定义价格: 
 *      REGISTRATION_FEE=0.5 yarn hardhat run scripts/setRegistrationFee.ts --network bsc
 *   3. 使用默认价格（1 BNB）: 
 *      yarn hardhat run scripts/setRegistrationFee.ts --network bsc
 */
async function main() {
  const network = hre.network.name;
  console.log(`\n🌐 网络: ${network}`);

  // 获取账户：优先使用环境变量中的私钥，否则使用默认账户
  let deployer;
  const deployerPrivateKey = process.env.DEPLOYER_PRIVATE_KEY;
  
  if (deployerPrivateKey) {
    // 使用环境变量中的私钥创建账户
    const provider = new ethers.JsonRpcProvider((hre.network.config as any).url);
    deployer = new ethers.Wallet(deployerPrivateKey, provider);
    console.log(`📝 使用环境变量中的账户: ${deployer.address}`);
  } else {
    // 使用默认账户
    [deployer] = await hre.ethers.getSigners();
    console.log(`📝 使用默认账户: ${deployer.address}`);
    console.log(`💡 提示: 如果此账户不是合约所有者，请设置 DEPLOYER_PRIVATE_KEY 环境变量`);
  }

  // 检查账户余额
  const balance = await hre.ethers.provider.getBalance(deployer.address);
  console.log(`💰 账户余额: ${ethers.formatEther(balance)} BNB`);

  // 根据网络获取合约地址
  const deploymentPath = path.join(__dirname, `../deployments/${network}/AgentStore.json`);
  if (!fs.existsSync(deploymentPath)) {
    throw new Error(`❌ 未找到 ${network} 网络的部署记录，请先部署合约`);
  }
  const deployedContracts = JSON.parse(fs.readFileSync(deploymentPath, "utf-8"));
  const contractAddress = deployedContracts.address;
  if (!contractAddress) {
    throw new Error("❌ 未找到合约地址，请先部署合约");
  }
  console.log(`📄 合约地址: ${contractAddress}`);

  // 连接合约（使用正确的 signer）
  const agentStore = await hre.ethers.getContractAt("AgentStore", contractAddress, deployer);

  // 检查合约所有者
  const owner = await agentStore.owner();
  console.log(`👤 合约所有者: ${owner}`);
  
  if (owner.toLowerCase() !== deployer.address.toLowerCase()) {
    throw new Error(`❌ 当前账户不是合约所有者！所有者是: ${owner}`);
  }

  // 获取当前注册费用
  const currentFee = await agentStore.registrationFee();
  console.log(`\n📊 当前注册费用: ${ethers.formatEther(currentFee)} BNB`);

  // 从环境变量获取新价格，如果没有则使用默认值 1 BNB
  const feeFromEnv = process.env.REGISTRATION_FEE;
  const feeAmount = feeFromEnv ? parseFloat(feeFromEnv) : 1.0;
  
  if (isNaN(feeAmount) || feeAmount < 0) {
    throw new Error("❌ 无效的价格值，请使用有效的数字（例如: 0.5, 1, 1.5）");
  }
  
  const newFee = ethers.parseEther(feeAmount.toString());
  console.log(`\n🔄 设置新注册费用: ${ethers.formatEther(newFee)} BNB`);

  // 如果费用相同，不需要更新
  if (currentFee.toString() === newFee.toString()) {
    console.log(`✅ 注册费用已经是 ${ethers.formatEther(newFee)} BNB，无需更新`);
    return;
  }

  // 调用合约方法
  console.log("\n⏳ 发送交易...");
  const tx = await agentStore.setRegistrationFee(newFee);
  console.log(`📤 交易哈希: ${tx.hash}`);
  console.log("⏳ 等待确认...");

  const receipt = await tx.wait();
  console.log(`✅ 交易已确认！区块号: ${receipt?.blockNumber}`);

  // 验证新费用
  const updatedFee = await agentStore.registrationFee();
  console.log(`\n✅ 新注册费用: ${ethers.formatEther(updatedFee)} BNB`);
  console.log("🎉 注册费用更新成功！\n");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });

