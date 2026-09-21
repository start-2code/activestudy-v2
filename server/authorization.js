export const requireTeacher = (req, res, next) => {
  if (req.userRole !== 'teacher') {
    return res.status(403).json({ success: false, error: 'Only teachers can perform this action' });
  }
  next();
};