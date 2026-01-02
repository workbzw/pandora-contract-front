import { ethers } from "hardhat";
import { config } from "hardhat";
import * as fs from "fs";
import * as path from "path";

// 读取 ABI 文件
const abiPath = path.join(__dirname, "../../../PAYMENT_SBT_ABI.json");
const PaymentSBT_ABI = JSON.parse(fs.readFileSync(abiPath, "utf-8"));

/**
 * 测试 withdraw 功能
 * 
 * 使用方法:
 * yarn hardhat run scripts/testWithdraw.ts --network bsc
 * yarn hardhat run scripts/testWithdraw.ts --network bscTestnet
 * 
 * 或者指定合约地址和提取金额:
 * yarn hardhat run scripts/testWithdraw.ts --network bsc <合约地址> <提取金额(BNB)> <接收地址>
 */
async function main() {
  // 获取网络配置
  const networkName = process.argv[2] || "bsc";
  const network = config.networks[networkName];
  
  // 从命令行参数获取参数
  const args = process.argv.slice(3).filter(arg => !arg.startsWith("--"));
  
  let PAYMENT_SBT_ADDRESS: string;
  let withdrawAmount: string = "0"; // 0 表示提取全部
  let recipientAddress: string = "";
  
  // 解析参数
  if (args.length > 0 && args[0].startsWith("0x") && args[0].length === 42) {
    PAYMENT_SBT_ADDRESS = args[0];
    console.log(`📌 使用命令行指定的合约地址: ${PAYMENT_SBT_ADDRESS}`);
    
    if (args.length > 1) {
      withdrawAmount = args[1];
      console.log(`💰 提取金额: ${withdrawAmount} BNB (0 表示提取全部)`);
    }
    
    if (args.length > 2 && args[2].startsWith("0x") && args[2].length === 42) {
      recipientAddress = args[2];
      console.log(`📤 接收地址: ${recipientAddress}`);
    }
  } else {
    // 尝试从 deployedContracts 读取
    try {
      const deployedContractsPath = path.join(__dirname, "../../nextjs/contracts/deployedContracts.ts");
      const deployedContractsContent = fs.readFileSync(deployedContractsPath, "utf-8");
      
      // 根据网络选择 chainId
      const chainId = networkName === "bsc" ? "56" : "97";
      const addressMatch = deployedContractsContent.match(
        new RegExp(`${chainId}:\\s*{[^}]*PaymentSBT:\\s*{[^}]*address:\\s*"([^"]+)"`, "s")
      );
      
      if (addressMatch && addressMatch[1]) {
        PAYMENT_SBT_ADDRESS = addressMatch[1];
        console.log(`📌 从 deployedContracts.ts 读取的合约地址: ${PAYMENT_SBT_ADDRESS}`);
      } else {
        // 尝试从部署文件读取
        const deploymentPath = path.join(__dirname, `../deployments/${networkName}/PaymentSBT.json`);
        if (fs.existsSync(deploymentPath)) {
          const deployment = JSON.parse(fs.readFileSync(deploymentPath, "utf-8"));
          PAYMENT_SBT_ADDRESS = deployment.address;
          console.log(`📌 从部署文件读取的合约地址: ${PAYMENT_SBT_ADDRESS}`);
        } else {
          console.error("❌ 无法找到合约地址，请提供合约地址作为参数");
          return;
        }
      }
    } catch (error) {
      console.error("❌ 无法读取合约地址，请提供合约地址作为参数");
      return;
    }
  }
  
  if (!network || !("url" in network)) {
    console.error(`❌ 网络 ${networkName} 未配置或无效`);
    return;
  }

  console.log(`\n📡 连接到网络: ${networkName}`);
  console.log(`📍 RPC URL: ${network.url}`);
  console.log(`📄 合约地址: ${PAYMENT_SBT_ADDRESS}\n`);

  // 创建 provider
  const provider = new ethers.JsonRpcProvider(network.url);
  
  // 创建合约实例
  const contract = new ethers.Contract(PAYMENT_SBT_ADDRESS, PaymentSBT_ABI, provider);

  try {
    // 1. 检查合约余额
    console.log("=".repeat(80));
    console.log("1️⃣  检查合约状态");
    console.log("=".repeat(80));
    
    const contractBalance = await contract.getContractBalance();
    const balanceInBNB = ethers.formatEther(contractBalance);
    console.log(`📊 合约余额: ${balanceInBNB} BNB (${contractBalance.toString()} wei)`);
    
    if (contractBalance === 0n) {
      console.log("⚠️  合约余额为 0，无法提取");
      return;
    }
    
    // 2. 检查授权提取者
    const authorizedWithdrawer = await contract.authorizedWithdrawer();
    console.log(`🔐 授权提取者: ${authorizedWithdrawer}`);
    
    // 3. 获取授权提取者的私钥
    const withdrawerPrivateKey = process.env.WITHDRAWER_PRIVATE_KEY;
    if (!withdrawerPrivateKey) {
      console.error("\n❌ 错误: 未设置 WITHDRAWER_PRIVATE_KEY 环境变量");
      console.log("💡 提示: 请在 .env 文件中设置 WITHDRAWER_PRIVATE_KEY");
      console.log("   或者使用 authorizedWithdrawer 地址对应的私钥");
      return;
    }
    
    // 4. 创建授权提取者的 signer
    const withdrawerSigner = new ethers.Wallet(withdrawerPrivateKey, provider);
    const withdrawerAddress = await withdrawerSigner.getAddress();
    
    console.log(`\n👤 使用地址: ${withdrawerAddress}`);
    
    if (withdrawerAddress.toLowerCase() !== authorizedWithdrawer.toLowerCase()) {
      console.error(`\n❌ 错误: 提供的私钥对应的地址 (${withdrawerAddress}) 不是授权提取者 (${authorizedWithdrawer})`);
      return;
    }
    
    // 5. 检查接收地址
    if (!recipientAddress) {
      recipientAddress = withdrawerAddress;
      console.log(`📤 未指定接收地址，使用提取者地址: ${recipientAddress}`);
    }
    
    // 6. 计算提取金额
    let withdrawAmountWei: bigint;
    if (withdrawAmount === "0" || withdrawAmount === "") {
      withdrawAmountWei = contractBalance;
      console.log(`💰 提取全部余额: ${ethers.formatEther(withdrawAmountWei)} BNB`);
    } else {
      withdrawAmountWei = ethers.parseEther(withdrawAmount);
      if (withdrawAmountWei > contractBalance) {
        console.error(`\n❌ 错误: 提取金额 (${ethers.formatEther(withdrawAmountWei)} BNB) 超过合约余额 (${balanceInBNB} BNB)`);
        return;
      }
      console.log(`💰 提取金额: ${ethers.formatEther(withdrawAmountWei)} BNB`);
    }
    
    // 7. 检查接收地址余额（提取前）
    const recipientBalanceBefore = await provider.getBalance(recipientAddress);
    console.log(`\n📊 接收地址提取前余额: ${ethers.formatEther(recipientBalanceBefore)} BNB`);
    
    // 8. 创建带 signer 的合约实例
    const contractWithSigner = contract.connect(withdrawerSigner);
    
    // 9. 执行提取
    console.log("\n" + "=".repeat(80));
    console.log("2️⃣  执行提取");
    console.log("=".repeat(80));
    console.log(`📤 从合约提取 ${ethers.formatEther(withdrawAmountWei)} BNB 到 ${recipientAddress}...`);
    
    const tx = await contractWithSigner.withdraw(recipientAddress, withdrawAmountWei);
    console.log(`📝 交易哈希: ${tx.hash}`);
    console.log(`⏳ 等待交易确认...`);
    
    const receipt = await tx.wait();
    console.log(`✅ 交易已确认！区块号: ${receipt.blockNumber}`);
    
    // 10. 验证结果
    console.log("\n" + "=".repeat(80));
    console.log("3️⃣  验证结果");
    console.log("=".repeat(80));
    
    // 检查合约余额
    const contractBalanceAfter = await contract.getContractBalance();
    const balanceAfterInBNB = ethers.formatEther(contractBalanceAfter);
    console.log(`📊 合约提取后余额: ${balanceAfterInBNB} BNB`);
    
    // 检查接收地址余额
    const recipientBalanceAfter = await provider.getBalance(recipientAddress);
    console.log(`📊 接收地址提取后余额: ${ethers.formatEther(recipientBalanceAfter)} BNB`);
    
    // 计算实际增加的余额（考虑 gas 费用）
    const actualIncrease = recipientBalanceAfter - recipientBalanceBefore;
    console.log(`📈 接收地址实际增加: ${ethers.formatEther(actualIncrease)} BNB`);
    
    // 验证提取金额
    const expectedDecrease = contractBalance - contractBalanceAfter;
    console.log(`📉 合约实际减少: ${ethers.formatEther(expectedDecrease)} BNB`);
    
    if (expectedDecrease === withdrawAmountWei) {
      console.log("\n✅ 提取成功！金额正确");
    } else {
      console.log("\n⚠️  警告: 提取金额与预期不符");
    }
    
    // 11. 查看事件
    console.log("\n" + "=".repeat(80));
    console.log("4️⃣  提取事件");
    console.log("=".repeat(80));
    
    const withdrawalEvent = receipt.logs.find((log: any) => {
      try {
        const parsed = contract.interface.parseLog(log);
        return parsed && parsed.name === "Withdrawal";
      } catch {
        return false;
      }
    });
    
    if (withdrawalEvent) {
      const parsed = contract.interface.parseLog(withdrawalEvent);
      console.log(`📤 提取到: ${parsed.args.to}`);
      console.log(`💰 提取金额: ${ethers.formatEther(parsed.args.amount)} BNB`);
      console.log(`⏰ 时间戳: ${new Date(Number(parsed.args.timestamp) * 1000).toLocaleString()}`);
    }
    
    console.log("\n" + "=".repeat(80));
    console.log("🎉 测试完成！");
    console.log("=".repeat(80) + "\n");
    
  } catch (error: any) {
    console.error("\n❌ 错误:", error.message);
    if (error.reason) {
      console.error("📝 原因:", error.reason);
    }
    if (error.data) {
      console.error("📄 数据:", error.data);
    }
    process.exit(1);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

